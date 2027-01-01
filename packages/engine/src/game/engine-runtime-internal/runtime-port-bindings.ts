/**
 * Live, statically typed bindings used by the bootstrap modules.
 * Composition installs every binding before the public engine API is used.
 */
import type { RuntimePortGroups } from "./runtime-port-contracts";

export let corpRunnerActionPaidWindowActions: RuntimePortGroups["actionRuntimeHosts"]["corpRunnerActionPaidWindowActions"];
export let runnerRunSpecialEffectActions: RuntimePortGroups["actionRuntimeHosts"]["runnerRunSpecialEffectActions"];
export let specialZoneHarnessActions: RuntimePortGroups["actionRuntimeHosts"]["specialZoneHarnessActions"];
export let turnBasicExecutionHost: RuntimePortGroups["actionRuntimeHosts"]["turnBasicExecutionHost"];
export let creditEconomyExecutionHost: RuntimePortGroups["actionRuntimeHosts"]["creditEconomyExecutionHost"];
export let resumeEndTurnAfterTagPrevention: RuntimePortGroups["turnRuntimeResolvers"]["resumeEndTurnAfterTagPrevention"];
export let resumeTurnEndDeferredDamage: RuntimePortGroups["turnRuntimeResolvers"]["resumeTurnEndDeferredDamage"];
export let resumeRunnerEndTurnAfterDamage: RuntimePortGroups["turnRuntimeResolvers"]["resumeRunnerEndTurnAfterDamage"];
export let endTurn: RuntimePortGroups["turnRuntimeResolvers"]["endTurn"];
export let startDiscardPhase: RuntimePortGroups["turnRuntimeResolvers"]["startDiscardPhase"];
export let appendResolvedEffectsToPayload: RuntimePortGroups["turnRuntimeResolvers"]["appendResolvedEffectsToPayload"];
export let applyRunnerForgoNextAction: RuntimePortGroups["turnRuntimeResolvers"]["applyRunnerForgoNextAction"];
export let addRunnerFutureActionDebt: RuntimePortGroups["turnRuntimeResolvers"]["addRunnerFutureActionDebt"];
export let consumeRunnerFutureActionDebt: RuntimePortGroups["turnRuntimeResolvers"]["consumeRunnerFutureActionDebt"];
export let filterActionsForRestrictedExtraActions: RuntimePortGroups["turnRuntimeResolvers"]["filterActionsForRestrictedExtraActions"];
export let consumeRestrictedExtraActionForAction: RuntimePortGroups["turnRuntimeResolvers"]["consumeRestrictedExtraActionForAction"];
export let startRunnerTurn: RuntimePortGroups["turnRuntimeResolvers"]["startRunnerTurn"];
export let resumeStartOfTurnAfterTagPrevention: RuntimePortGroups["turnRuntimeResolvers"]["resumeStartOfTurnAfterTagPrevention"];
export let applyCorpStartOfTurnEffects: RuntimePortGroups["turnRuntimeResolvers"]["applyCorpStartOfTurnEffects"];
export let openCorpStartTurnRestrictedActionOffers: RuntimePortGroups["turnRuntimeResolvers"]["openCorpStartTurnRestrictedActionOffers"];
export let applyRunnerStartOfTurnEffects: RuntimePortGroups["turnRuntimeResolvers"]["applyRunnerStartOfTurnEffects"];
export let queueIncubatorStartOfTurnTransforms: RuntimePortGroups["turnRuntimeResolvers"]["queueIncubatorStartOfTurnTransforms"];
export let forfeitCorpAgendaForPointCost: RuntimePortGroups["corpRuntimeResolvers"]["forfeitCorpAgendaForPointCost"];
export let activeObligationCount: RuntimePortGroups["corpRuntimeResolvers"]["activeObligationCount"];
export let addActiveObligation: RuntimePortGroups["corpRuntimeResolvers"]["addActiveObligation"];
export let spendCorpAgendaPointCost: RuntimePortGroups["corpRuntimeResolvers"]["spendCorpAgendaPointCost"];
export let hardwareTrashByCounterLegalActions: RuntimePortGroups["corpRuntimeResolvers"]["hardwareTrashByCounterLegalActions"];
export let startRunnerInstalledMultiTrashChoice: RuntimePortGroups["corpRuntimeResolvers"]["startRunnerInstalledMultiTrashChoice"];
export let isInstalledCorpCardAdvanceable: RuntimePortGroups["corpRuntimeResolvers"]["isInstalledCorpCardAdvanceable"];
export let startCardImplementationAdvancementDistributionChoice: RuntimePortGroups["corpRuntimeResolvers"]["startCardImplementationAdvancementDistributionChoice"];
export let moveAdvancementOptions: RuntimePortGroups["corpRuntimeResolvers"]["moveAdvancementOptions"];
export let startCardImplementationMoveAdvancementChoice: RuntimePortGroups["corpRuntimeResolvers"]["startCardImplementationMoveAdvancementChoice"];
export let awardRunnerEventAgendaPoint: RuntimePortGroups["corpRuntimeResolvers"]["awardRunnerEventAgendaPoint"];
export let choiceAction: RuntimePortGroups["corpRuntimeResolvers"]["choiceAction"];
export let abilityMetadata: RuntimePortGroups["corpRuntimeResolvers"]["abilityMetadata"];
export let scoredAgendaFlowHost: RuntimePortGroups["actionRuntimeHosts"]["scoredAgendaFlowHost"];
export let scoredAgendaAbilityHost: RuntimePortGroups["actionRuntimeHosts"]["scoredAgendaAbilityHost"];
export let corpTraceDamageAbilityHost: RuntimePortGroups["actionRuntimeHosts"]["corpTraceDamageAbilityHost"];
export let corpSpecialDamageAbilityHost: RuntimePortGroups["actionRuntimeHosts"]["corpSpecialDamageAbilityHost"];
export let playCardExecutionHost: RuntimePortGroups["actionRuntimeHosts"]["playCardExecutionHost"];
export let corpOperationResolutionHost: RuntimePortGroups["actionRuntimeHosts"]["corpOperationResolutionHost"];
export let boardStateActionExecutionHost: RuntimePortGroups["actionRuntimeHosts"]["boardStateActionExecutionHost"];
export let hasHiddenResourceAccessStartActions: RuntimePortGroups["actionRuntimeHosts"]["hasHiddenResourceAccessStartActions"];
export let pushCorpTraceDamageOrCardImplementationActions: RuntimePortGroups["actionRuntimeHosts"]["pushCorpTraceDamageOrCardImplementationActions"];
export let openPostMeatDamageReactionWindow: RuntimePortGroups["cardRuntimeResolvers"]["openPostMeatDamageReactionWindow"];
export let requiresDataFortInstallTarget: RuntimePortGroups["cardRuntimeResolvers"]["requiresDataFortInstallTarget"];
export let cardImplementationRunnerEventResolver: RuntimePortGroups["cardRuntimeResolvers"]["cardImplementationRunnerEventResolver"];
export let printedCostCardImplementationMakeRunEffect: RuntimePortGroups["cardRuntimeResolvers"]["printedCostCardImplementationMakeRunEffect"];
export let scoredAgendaKindForDefinition: RuntimePortGroups["cardRuntimeResolvers"]["scoredAgendaKindForDefinition"];
export let applyRunnerDrawSummaryPayload: RuntimePortGroups["cardRuntimeResolvers"]["applyRunnerDrawSummaryPayload"];
export let runnerDrawSummaryPublicPayload: RuntimePortGroups["cardRuntimeResolvers"]["runnerDrawSummaryPublicPayload"];
export let selectedServerIcebreakerStrengthCounterBonus: RuntimePortGroups["cardRuntimeHosts"]["selectedServerIcebreakerStrengthCounterBonus"];
export let permanentIcebreakerStrengthCounterBonus: RuntimePortGroups["cardRuntimeHosts"]["permanentIcebreakerStrengthCounterBonus"];
export let pumpAmountForLegalAction: RuntimePortGroups["cardRuntimeHosts"]["pumpAmountForLegalAction"];
export let breakAbilityForLegalAction: RuntimePortGroups["cardRuntimeHosts"]["breakAbilityForLegalAction"];
export let subroutinesForCurrentEncounter: RuntimePortGroups["cardRuntimeHosts"]["subroutinesForCurrentEncounter"];
export let runCardImplementationActionHost: RuntimePortGroups["cardRuntimeHosts"]["runCardImplementationActionHost"];
export let runStartCreditLossForServer: RuntimePortGroups["cardRuntimeHosts"]["runStartCreditLossForServer"];
export let runStartTaxForCorpRootAssets: RuntimePortGroups["cardRuntimeHosts"]["runStartTaxForCorpRootAssets"];
export let spendRunnerAccessTrashCredits: RuntimePortGroups["cardRuntimeHosts"]["spendRunnerAccessTrashCredits"];
export let runnerSpecialTriggerExecutionHost: RuntimePortGroups["cardRuntimeHosts"]["runnerSpecialTriggerExecutionHost"];
export let triggerAbilityExecutionHost: RuntimePortGroups["cardRuntimeHosts"]["triggerAbilityExecutionHost"];
export let installCardHost: RuntimePortGroups["cardRuntimeHosts"]["installCardHost"];
export let rezCardHost: RuntimePortGroups["cardRuntimeHosts"]["rezCardHost"];
export let traceOrchestrationHost: RuntimePortGroups["cardRuntimeHosts"]["traceOrchestrationHost"];
export let activatedCardImplementationExecutionHost: RuntimePortGroups["cardRuntimeHosts"]["activatedCardImplementationExecutionHost"];
export let shuffleGripTrashAndStackThenDrawForCardImplementation: RuntimePortGroups["cardRuntimeHosts"]["shuffleGripTrashAndStackThenDrawForCardImplementation"];
export let startRunnerPrivateLookChoice: RuntimePortGroups["choiceHiddenZoneResolvers"]["startRunnerPrivateLookChoice"];
export let startPostAccessInstalledProgramChoice: RuntimePortGroups["choiceHiddenZoneResolvers"]["startPostAccessInstalledProgramChoice"];
export let v1915InstalledRevealHelperIds: RuntimePortGroups["choiceHiddenZoneResolvers"]["v1915InstalledRevealHelperIds"];
export let hiddenZoneSearchHandlerHostBase: RuntimePortGroups["choiceHiddenZoneRuntime"]["hiddenZoneSearchHandlerHostBase"];
export let hiddenZoneSearchActivationTargetHost: RuntimePortGroups["choiceHiddenZoneRuntime"]["hiddenZoneSearchActivationTargetHost"];
export let hiddenZoneSearchActivationHandlerHost: RuntimePortGroups["choiceHiddenZoneRuntime"]["hiddenZoneSearchActivationHandlerHost"];
export let hiddenZoneArrangeChoiceHandlerHost: RuntimePortGroups["choiceHiddenZoneRuntime"]["hiddenZoneArrangeChoiceHandlerHost"];
export let hiddenZoneNonSearchChoiceHandlerHost: RuntimePortGroups["choiceHiddenZoneRuntime"]["hiddenZoneNonSearchChoiceHandlerHost"];
export let corpZoneChoiceHandlerHost: RuntimePortGroups["choiceHiddenZoneRuntime"]["corpZoneChoiceHandlerHost"];
export let pendingChoiceResolutionHost: RuntimePortGroups["choiceHiddenZoneRuntime"]["pendingChoiceResolutionHost"];
export let startDerezRezzedBlackIceChoice: RuntimePortGroups["choiceHiddenZoneRuntime"]["startDerezRezzedBlackIceChoice"];
export let startPayRezCostToTrashRezzedIceChoice: RuntimePortGroups["choiceHiddenZoneRuntime"]["startPayRezCostToTrashRezzedIceChoice"];
export let startCorpChoiceRezOrTrashIceChoice: RuntimePortGroups["choiceHiddenZoneRuntime"]["startCorpChoiceRezOrTrashIceChoice"];
export let startTrashUnrezzedIceChoice: RuntimePortGroups["choiceHiddenZoneRuntime"]["startTrashUnrezzedIceChoice"];
export let startPaidSourceReturnToGripChoice: RuntimePortGroups["choiceHiddenZoneRuntime"]["startPaidSourceReturnToGripChoice"];
export let corpAgendaPointTotal: RuntimePortGroups["choiceHiddenZoneRuntime"]["corpAgendaPointTotal"];
export let chooseCorpAgendasForPointCost: RuntimePortGroups["choiceHiddenZoneRuntime"]["chooseCorpAgendasForPointCost"];
export let selectedChoiceCardIds: RuntimePortGroups["choiceHiddenZoneRuntime"]["selectedChoiceCardIds"];
export let shuffleRunnerStack: RuntimePortGroups["choiceHiddenZoneRuntime"]["shuffleRunnerStack"];
export let revealCorpRdTop: RuntimePortGroups["choiceHiddenZoneRuntime"]["revealCorpRdTop"];
export let exposeInstalledCorpCardTargets: RuntimePortGroups["choiceHiddenZoneRuntime"]["exposeInstalledCorpCardTargets"];
export let exposeInstalledCorpCardForImplementation: RuntimePortGroups["choiceHiddenZoneRuntime"]["exposeInstalledCorpCardForImplementation"];
export let addCounterToAllInstalledRunnerIcebreakers: RuntimePortGroups["choiceHiddenZoneRuntime"]["addCounterToAllInstalledRunnerIcebreakers"];
export let shuffleCorpCardIntoRd: RuntimePortGroups["choiceHiddenZoneRuntime"]["shuffleCorpCardIntoRd"];
export let trashCorpInstalledCardsInScoredSourceServer: RuntimePortGroups["choiceHiddenZoneRuntime"]["trashCorpInstalledCardsInScoredSourceServer"];
export let startExposeInstalledCorpCardsChoice: RuntimePortGroups["choiceHiddenZoneRuntime"]["startExposeInstalledCorpCardsChoice"];
export let outermostIceExposures: RuntimePortGroups["choiceHiddenZoneRuntime"]["outermostIceExposures"];
export let exposeOutermostIceOfEachDataFort: RuntimePortGroups["choiceHiddenZoneRuntime"]["exposeOutermostIceOfEachDataFort"];
export let canInstallCorpRootCardInServer: RuntimePortGroups["flowRuntimeHosts"]["canInstallCorpRootCardInServer"];
export let corpRootAgendaOrNodeCapacityInServer: RuntimePortGroups["flowRuntimeHosts"]["corpRootAgendaOrNodeCapacityInServer"];
export let corpRegionUpgradeIdsInServer: RuntimePortGroups["flowRuntimeHosts"]["corpRegionUpgradeIdsInServer"];
export let startRun: RuntimePortGroups["flowRuntimeHosts"]["startRun"];
export let runnerTraceCounterEffectDefinitions: RuntimePortGroups["flowRuntimeHosts"]["runnerTraceCounterEffectDefinitions"];
export let runnerCounterDisplayName: RuntimePortGroups["flowRuntimeHosts"]["runnerCounterDisplayName"];
export let traceCounterEffectDefinitionFor: RuntimePortGroups["flowRuntimeHosts"]["traceCounterEffectDefinitionFor"];
export let runnerUtilityLongtailKindForCard: RuntimePortGroups["flowRuntimeHosts"]["runnerUtilityLongtailKindForCard"];
export let uniqueDirectLongtailImplementationForCard: RuntimePortGroups["flowRuntimeHosts"]["uniqueDirectLongtailImplementationForCard"];
export let isObligationDebtDefinition: RuntimePortGroups["flowRuntimeHosts"]["isObligationDebtDefinition"];
export let isDrawTaxSourceDefinition: RuntimePortGroups["flowRuntimeHosts"]["isDrawTaxSourceDefinition"];
export let applyRunnerTraceCounterRunStartEffects: RuntimePortGroups["flowRuntimeHosts"]["applyRunnerTraceCounterRunStartEffects"];
export let beginRunnerRunStartOrdering: RuntimePortGroups["flowRuntimeHosts"]["beginRunnerRunStartOrdering"];
export let applyRunStartRandomStrengthBonus: RuntimePortGroups["flowRuntimeHosts"]["applyRunStartRandomStrengthBonus"];
export let continueRun: RuntimePortGroups["flowRuntimeHosts"]["continueRun"];
export let addCurrentRunAccessCount: RuntimePortGroups["flowRuntimeHosts"]["addCurrentRunAccessCount"];
export let passCurrentEncounteredIce: RuntimePortGroups["flowRuntimeHosts"]["passCurrentEncounteredIce"];
export let icebreakerHasSpecial: RuntimePortGroups["flowRuntimeHosts"]["icebreakerHasSpecial"];
export let corpTraceCounterPoolSourceIds: RuntimePortGroups["flowRuntimeHosts"]["corpTraceCounterPoolSourceIds"];
export let corpTraceCounterPoolCounterType: RuntimePortGroups["flowRuntimeHosts"]["corpTraceCounterPoolCounterType"];
export let corpTraceCounterPoolTotal: RuntimePortGroups["flowRuntimeHosts"]["corpTraceCounterPoolTotal"];
export let spendCorpTraceCounterPoolCounters: RuntimePortGroups["flowRuntimeHosts"]["spendCorpTraceCounterPoolCounters"];
export let addCorpTraceCounterPoolCounters: RuntimePortGroups["flowRuntimeHosts"]["addCorpTraceCounterPoolCounters"];
export let rabbitTraceLimitReductionForIceTrace: RuntimePortGroups["flowRuntimeHosts"]["rabbitTraceLimitReductionForIceTrace"];
export let archivesAccessRequiresDecisionOrEffect: RuntimePortGroups["flowRuntimeHosts"]["archivesAccessRequiresDecisionOrEffect"];
export let runnerAccessActionHost: RuntimePortGroups["flowRuntimeHosts"]["runnerAccessActionHost"];
export let runnerEncounterActionHostForState: RuntimePortGroups["flowRuntimeHosts"]["runnerEncounterActionHostForState"];
export let runMovementHostForState: RuntimePortGroups["flowRuntimeHosts"]["runMovementHostForState"];
export let runRezWindowHostForState: RuntimePortGroups["flowRuntimeHosts"]["runRezWindowHostForState"];
export let fortRunSideFamiliesHostForState: RuntimePortGroups["flowRuntimeHosts"]["fortRunSideFamiliesHostForState"];
export let encounterEntryHostForState: RuntimePortGroups["flowRuntimeHosts"]["encounterEntryHostForState"];
export let successfulRunInterventionHost: RuntimePortGroups["flowRuntimeHosts"]["successfulRunInterventionHost"];
export let encounterSpecialWindowHostForState: RuntimePortGroups["flowRuntimeHosts"]["encounterSpecialWindowHostForState"];
export let runEndCleanupHost: RuntimePortGroups["flowRuntimeHosts"]["runEndCleanupHost"];
export let runnerBreakerActionExecutionHost: RuntimePortGroups["flowRuntimeHosts"]["runnerBreakerActionExecutionHost"];
export let startRunActionExecutionHost: RuntimePortGroups["flowRuntimeHosts"]["startRunActionExecutionHost"];
export let rezActionExecutionHost: RuntimePortGroups["flowRuntimeHosts"]["rezActionExecutionHost"];
export let breachStateHost: RuntimePortGroups["flowRuntimeHosts"]["breachStateHost"];
export let accessFlowHost: RuntimePortGroups["flowRuntimeHosts"]["accessFlowHost"];
export let runAccessTransitionHost: RuntimePortGroups["flowRuntimeHosts"]["runAccessTransitionHost"];
export let edgerunnerTempsInstallActionsRemaining: RuntimePortGroups["stateRuntimeServices"]["edgerunnerTempsInstallActionsRemaining"];
export let valuPakProgramInstallActionsRemaining: RuntimePortGroups["stateRuntimeServices"]["valuPakProgramInstallActionsRemaining"];
export let runnerInstallableProgramIdsForValuPak: RuntimePortGroups["stateRuntimeServices"]["runnerInstallableProgramIdsForValuPak"];
export let shouldOfferRunnerProgramTrashBeforeInstall: RuntimePortGroups["stateRuntimeServices"]["shouldOfferRunnerProgramTrashBeforeInstall"];
export let runnerDrawActionContext: RuntimePortGroups["stateRuntimeServices"]["runnerDrawActionContext"];
export let cardHasSubtype: RuntimePortGroups["stateRuntimeServices"]["cardHasSubtype"];
export let effectiveSubtypesForCard: RuntimePortGroups["stateRuntimeServices"]["effectiveSubtypesForCard"];
export let isRegionUpgrade: RuntimePortGroups["stateRuntimeServices"]["isRegionUpgrade"];
export let isUniqueCard: RuntimePortGroups["stateRuntimeServices"]["isUniqueCard"];
export let rezzedBlackIceIds: RuntimePortGroups["stateRuntimeServices"]["rezzedBlackIceIds"];
export let affordableRezzedInstalledIceIdsForRunner: RuntimePortGroups["stateRuntimeServices"]["affordableRezzedInstalledIceIdsForRunner"];
export let unrezzedInstalledIceIds: RuntimePortGroups["stateRuntimeServices"]["unrezzedInstalledIceIds"];
export let hasInstalledUniqueCardDefinition: RuntimePortGroups["stateRuntimeServices"]["hasInstalledUniqueCardDefinition"];
export let canHostProgramOnDaemon: RuntimePortGroups["stateRuntimeServices"]["canHostProgramOnDaemon"];
export let hostedProgramStrengthModifier: RuntimePortGroups["stateRuntimeServices"]["hostedProgramStrengthModifier"];
export let icebreakerEncounterStrengthBonus: RuntimePortGroups["stateRuntimeServices"]["icebreakerEncounterStrengthBonus"];
export let rezzedCorpRootCardIds: RuntimePortGroups["stateRuntimeServices"]["rezzedCorpRootCardIds"];
export let iceStrengthFor: RuntimePortGroups["stateRuntimeServices"]["iceStrengthFor"];
export let runRemainderStrengthBonusForBreaker: RuntimePortGroups["stateRuntimeServices"]["runRemainderStrengthBonusForBreaker"];
export let breakSubroutineCostBreakdown: RuntimePortGroups["stateRuntimeServices"]["breakSubroutineCostBreakdown"];
export let hasInstalledRunnerApDamageReducerHardware: RuntimePortGroups["stateRuntimeServices"]["hasInstalledRunnerApDamageReducerHardware"];
export let virusCounterImplementationForCard: RuntimePortGroups["stateRuntimeServices"]["virusCounterImplementationForCard"];
export let corpUtilityImplementationForCard: RuntimePortGroups["stateRuntimeServices"]["corpUtilityImplementationForCard"];
export let hasCorpUtilityKind: RuntimePortGroups["stateRuntimeServices"]["hasCorpUtilityKind"];
export let cardInstallCapabilitiesForDefinition: RuntimePortGroups["stateRuntimeServices"]["cardInstallCapabilitiesForDefinition"];
export let rootInstallRezzesOnInstall: RuntimePortGroups["stateRuntimeServices"]["rootInstallRezzesOnInstall"];
export let installedRunnerVirusSourceIds: RuntimePortGroups["stateRuntimeServices"]["installedRunnerVirusSourceIds"];
export let poxCountersForServer: RuntimePortGroups["stateRuntimeServices"]["poxCountersForServer"];
export let spyCountersForServer: RuntimePortGroups["stateRuntimeServices"]["spyCountersForServer"];
export let corpIceInstallTotalCost: RuntimePortGroups["stateRuntimeServices"]["corpIceInstallTotalCost"];
export let serverDifficultyIncreaseFromRunCounters: RuntimePortGroups["stateCorpRuntimeResolvers"]["serverDifficultyIncreaseFromRunCounters"];
export let discardRandomCorpHqCards: RuntimePortGroups["lifecycleRuntime"]["discardRandomCorpHqCards"];
export let trashRunnerInstalledProgram: RuntimePortGroups["lifecycleRuntime"]["trashRunnerInstalledProgram"];
export let runnerProgramUsesMemory: RuntimePortGroups["lifecycleRuntime"]["runnerProgramUsesMemory"];
export let trashRunnerInstalledCardToHeap: RuntimePortGroups["lifecycleRuntime"]["trashRunnerInstalledCardToHeap"];
export let trashRunnerInstalledCardsToHeapBatch: RuntimePortGroups["lifecycleRuntime"]["trashRunnerInstalledCardsToHeapBatch"];
export let returnRunnerInstalledCardToGrip: RuntimePortGroups["lifecycleRuntime"]["returnRunnerInstalledCardToGrip"];
export let removeRunnerInstalledCardFromGame: RuntimePortGroups["lifecycleRuntime"]["removeRunnerInstalledCardFromGame"];
export let returnRunnerInstalledProgramsToGripForAccess: RuntimePortGroups["lifecycleRuntime"]["returnRunnerInstalledProgramsToGripForAccess"];
export let trashCorpInstalledCardToArchives: RuntimePortGroups["lifecycleRuntime"]["trashCorpInstalledCardToArchives"];
export let resolveFortCapacityCleanupChoice: RuntimePortGroups["lifecycleRuntime"]["resolveFortCapacityCleanupChoice"];
export let drawRunnerCard: RuntimePortGroups["lifecycleRuntime"]["drawRunnerCard"];
export let drawRunnerCards: RuntimePortGroups["lifecycleRuntime"]["drawRunnerCards"];
export let resumeResourceControlAfterCreditReplacement: RuntimePortGroups["lifecycleRuntime"]["resumeResourceControlAfterCreditReplacement"];
export let resumeRunnerDrawSequenceAfterTagPrevention: RuntimePortGroups["lifecycleRuntime"]["resumeRunnerDrawSequenceAfterTagPrevention"];
export let spendRecurringTraceCreditPool: RuntimePortGroups["stateCorpRuntimeResolvers"]["spendRecurringTraceCreditPool"];
export let resolveTraceHardwareWreckerSuccess: RuntimePortGroups["stateRuntimeResolvers"]["resolveTraceHardwareWreckerSuccess"];
export let resolveTraceTrashRunnerResourceSuccess: RuntimePortGroups["stateRuntimeResolvers"]["resolveTraceTrashRunnerResourceSuccess"];
export let encounterTemporaryTraceCreditsAvailable: RuntimePortGroups["stateRuntimeResolvers"]["encounterTemporaryTraceCreditsAvailable"];
export let spendEncounterTemporaryTraceCredits: RuntimePortGroups["stateRuntimeResolvers"]["spendEncounterTemporaryTraceCredits"];
export let executeEffectCommands: RuntimePortGroups["stateRuntimeResolvers"]["executeEffectCommands"];
export let withoutVariableIceState: RuntimePortGroups["stateRuntimeResolvers"]["withoutVariableIceState"];
export let clickCostForAction: RuntimePortGroups["stateRuntimeResolvers"]["clickCostForAction"];
export let creditCostForAction: RuntimePortGroups["stateRuntimeResolvers"]["creditCostForAction"];
export let addVirusCounterWithCounterPrevention: RuntimePortGroups["stateRuntimeResolvers"]["addVirusCounterWithCounterPrevention"];
export let preventOneVirusCounterWithCounterPrevention: RuntimePortGroups["stateRuntimeResolvers"]["preventOneVirusCounterWithCounterPrevention"];
export let totalCounters: RuntimePortGroups["stateRuntimeResolvers"]["totalCounters"];
export let availableRunnerProgramInstallCredits: RuntimePortGroups["stateRuntimeResolvers"]["availableRunnerProgramInstallCredits"];
export let runnerCostPenaltySupportCreditCapacity: RuntimePortGroups["stateRuntimeResolvers"]["runnerCostPenaltySupportCreditCapacity"];
export let openRunnerCostPenaltySupportWindow: RuntimePortGroups["stateRuntimeResolvers"]["openRunnerCostPenaltySupportWindow"];
export let spendRunnerInstallCredits: RuntimePortGroups["stateRuntimeResolvers"]["spendRunnerInstallCredits"];
export let availableRunnerTagRemovalCredits: RuntimePortGroups["stateRuntimeResolvers"]["availableRunnerTagRemovalCredits"];

export function installRuntimePortBindings(ports: RuntimePortGroups): void {
  corpRunnerActionPaidWindowActions =
    ports.actionRuntimeHosts.corpRunnerActionPaidWindowActions;
  runnerRunSpecialEffectActions =
    ports.actionRuntimeHosts.runnerRunSpecialEffectActions;
  specialZoneHarnessActions =
    ports.actionRuntimeHosts.specialZoneHarnessActions;
  turnBasicExecutionHost = ports.actionRuntimeHosts.turnBasicExecutionHost;
  creditEconomyExecutionHost =
    ports.actionRuntimeHosts.creditEconomyExecutionHost;
  resumeEndTurnAfterTagPrevention =
    ports.turnRuntimeResolvers.resumeEndTurnAfterTagPrevention;
  resumeTurnEndDeferredDamage =
    ports.turnRuntimeResolvers.resumeTurnEndDeferredDamage;
  resumeRunnerEndTurnAfterDamage =
    ports.turnRuntimeResolvers.resumeRunnerEndTurnAfterDamage;
  endTurn = ports.turnRuntimeResolvers.endTurn;
  startDiscardPhase = ports.turnRuntimeResolvers.startDiscardPhase;
  appendResolvedEffectsToPayload =
    ports.turnRuntimeResolvers.appendResolvedEffectsToPayload;
  applyRunnerForgoNextAction =
    ports.turnRuntimeResolvers.applyRunnerForgoNextAction;
  addRunnerFutureActionDebt =
    ports.turnRuntimeResolvers.addRunnerFutureActionDebt;
  consumeRunnerFutureActionDebt =
    ports.turnRuntimeResolvers.consumeRunnerFutureActionDebt;
  filterActionsForRestrictedExtraActions =
    ports.turnRuntimeResolvers.filterActionsForRestrictedExtraActions;
  consumeRestrictedExtraActionForAction =
    ports.turnRuntimeResolvers.consumeRestrictedExtraActionForAction;
  startRunnerTurn = ports.turnRuntimeResolvers.startRunnerTurn;
  resumeStartOfTurnAfterTagPrevention =
    ports.turnRuntimeResolvers.resumeStartOfTurnAfterTagPrevention;
  applyCorpStartOfTurnEffects =
    ports.turnRuntimeResolvers.applyCorpStartOfTurnEffects;
  openCorpStartTurnRestrictedActionOffers =
    ports.turnRuntimeResolvers.openCorpStartTurnRestrictedActionOffers;
  applyRunnerStartOfTurnEffects =
    ports.turnRuntimeResolvers.applyRunnerStartOfTurnEffects;
  queueIncubatorStartOfTurnTransforms =
    ports.turnRuntimeResolvers.queueIncubatorStartOfTurnTransforms;
  forfeitCorpAgendaForPointCost =
    ports.corpRuntimeResolvers.forfeitCorpAgendaForPointCost;
  activeObligationCount = ports.corpRuntimeResolvers.activeObligationCount;
  addActiveObligation = ports.corpRuntimeResolvers.addActiveObligation;
  spendCorpAgendaPointCost =
    ports.corpRuntimeResolvers.spendCorpAgendaPointCost;
  hardwareTrashByCounterLegalActions =
    ports.corpRuntimeResolvers.hardwareTrashByCounterLegalActions;
  startRunnerInstalledMultiTrashChoice =
    ports.corpRuntimeResolvers.startRunnerInstalledMultiTrashChoice;
  isInstalledCorpCardAdvanceable =
    ports.corpRuntimeResolvers.isInstalledCorpCardAdvanceable;
  startCardImplementationAdvancementDistributionChoice =
    ports.corpRuntimeResolvers
      .startCardImplementationAdvancementDistributionChoice;
  moveAdvancementOptions = ports.corpRuntimeResolvers.moveAdvancementOptions;
  startCardImplementationMoveAdvancementChoice =
    ports.corpRuntimeResolvers.startCardImplementationMoveAdvancementChoice;
  awardRunnerEventAgendaPoint =
    ports.corpRuntimeResolvers.awardRunnerEventAgendaPoint;
  choiceAction = ports.corpRuntimeResolvers.choiceAction;
  abilityMetadata = ports.corpRuntimeResolvers.abilityMetadata;
  scoredAgendaFlowHost = ports.actionRuntimeHosts.scoredAgendaFlowHost;
  scoredAgendaAbilityHost = ports.actionRuntimeHosts.scoredAgendaAbilityHost;
  corpTraceDamageAbilityHost =
    ports.actionRuntimeHosts.corpTraceDamageAbilityHost;
  corpSpecialDamageAbilityHost =
    ports.actionRuntimeHosts.corpSpecialDamageAbilityHost;
  playCardExecutionHost = ports.actionRuntimeHosts.playCardExecutionHost;
  corpOperationResolutionHost =
    ports.actionRuntimeHosts.corpOperationResolutionHost;
  boardStateActionExecutionHost =
    ports.actionRuntimeHosts.boardStateActionExecutionHost;
  hasHiddenResourceAccessStartActions =
    ports.actionRuntimeHosts.hasHiddenResourceAccessStartActions;
  pushCorpTraceDamageOrCardImplementationActions =
    ports.actionRuntimeHosts.pushCorpTraceDamageOrCardImplementationActions;
  openPostMeatDamageReactionWindow =
    ports.cardRuntimeResolvers.openPostMeatDamageReactionWindow;
  requiresDataFortInstallTarget =
    ports.cardRuntimeResolvers.requiresDataFortInstallTarget;
  cardImplementationRunnerEventResolver =
    ports.cardRuntimeResolvers.cardImplementationRunnerEventResolver;
  printedCostCardImplementationMakeRunEffect =
    ports.cardRuntimeResolvers.printedCostCardImplementationMakeRunEffect;
  scoredAgendaKindForDefinition =
    ports.cardRuntimeResolvers.scoredAgendaKindForDefinition;
  applyRunnerDrawSummaryPayload =
    ports.cardRuntimeResolvers.applyRunnerDrawSummaryPayload;
  runnerDrawSummaryPublicPayload =
    ports.cardRuntimeResolvers.runnerDrawSummaryPublicPayload;
  selectedServerIcebreakerStrengthCounterBonus =
    ports.cardRuntimeHosts.selectedServerIcebreakerStrengthCounterBonus;
  permanentIcebreakerStrengthCounterBonus =
    ports.cardRuntimeHosts.permanentIcebreakerStrengthCounterBonus;
  pumpAmountForLegalAction = ports.cardRuntimeHosts.pumpAmountForLegalAction;
  breakAbilityForLegalAction =
    ports.cardRuntimeHosts.breakAbilityForLegalAction;
  subroutinesForCurrentEncounter =
    ports.cardRuntimeHosts.subroutinesForCurrentEncounter;
  runCardImplementationActionHost =
    ports.cardRuntimeHosts.runCardImplementationActionHost;
  runStartCreditLossForServer =
    ports.cardRuntimeHosts.runStartCreditLossForServer;
  runStartTaxForCorpRootAssets =
    ports.cardRuntimeHosts.runStartTaxForCorpRootAssets;
  spendRunnerAccessTrashCredits =
    ports.cardRuntimeHosts.spendRunnerAccessTrashCredits;
  runnerSpecialTriggerExecutionHost =
    ports.cardRuntimeHosts.runnerSpecialTriggerExecutionHost;
  triggerAbilityExecutionHost =
    ports.cardRuntimeHosts.triggerAbilityExecutionHost;
  installCardHost = ports.cardRuntimeHosts.installCardHost;
  rezCardHost = ports.cardRuntimeHosts.rezCardHost;
  traceOrchestrationHost = ports.cardRuntimeHosts.traceOrchestrationHost;
  activatedCardImplementationExecutionHost =
    ports.cardRuntimeHosts.activatedCardImplementationExecutionHost;
  shuffleGripTrashAndStackThenDrawForCardImplementation =
    ports.cardRuntimeHosts
      .shuffleGripTrashAndStackThenDrawForCardImplementation;
  startRunnerPrivateLookChoice =
    ports.choiceHiddenZoneResolvers.startRunnerPrivateLookChoice;
  startPostAccessInstalledProgramChoice =
    ports.choiceHiddenZoneResolvers.startPostAccessInstalledProgramChoice;
  v1915InstalledRevealHelperIds =
    ports.choiceHiddenZoneResolvers.v1915InstalledRevealHelperIds;
  hiddenZoneSearchHandlerHostBase =
    ports.choiceHiddenZoneRuntime.hiddenZoneSearchHandlerHostBase;
  hiddenZoneSearchActivationTargetHost =
    ports.choiceHiddenZoneRuntime.hiddenZoneSearchActivationTargetHost;
  hiddenZoneSearchActivationHandlerHost =
    ports.choiceHiddenZoneRuntime.hiddenZoneSearchActivationHandlerHost;
  hiddenZoneArrangeChoiceHandlerHost =
    ports.choiceHiddenZoneRuntime.hiddenZoneArrangeChoiceHandlerHost;
  hiddenZoneNonSearchChoiceHandlerHost =
    ports.choiceHiddenZoneRuntime.hiddenZoneNonSearchChoiceHandlerHost;
  corpZoneChoiceHandlerHost =
    ports.choiceHiddenZoneRuntime.corpZoneChoiceHandlerHost;
  pendingChoiceResolutionHost =
    ports.choiceHiddenZoneRuntime.pendingChoiceResolutionHost;
  startDerezRezzedBlackIceChoice =
    ports.choiceHiddenZoneRuntime.startDerezRezzedBlackIceChoice;
  startPayRezCostToTrashRezzedIceChoice =
    ports.choiceHiddenZoneRuntime.startPayRezCostToTrashRezzedIceChoice;
  startCorpChoiceRezOrTrashIceChoice =
    ports.choiceHiddenZoneRuntime.startCorpChoiceRezOrTrashIceChoice;
  startTrashUnrezzedIceChoice =
    ports.choiceHiddenZoneRuntime.startTrashUnrezzedIceChoice;
  startPaidSourceReturnToGripChoice =
    ports.choiceHiddenZoneRuntime.startPaidSourceReturnToGripChoice;
  corpAgendaPointTotal = ports.choiceHiddenZoneRuntime.corpAgendaPointTotal;
  chooseCorpAgendasForPointCost =
    ports.choiceHiddenZoneRuntime.chooseCorpAgendasForPointCost;
  selectedChoiceCardIds = ports.choiceHiddenZoneRuntime.selectedChoiceCardIds;
  shuffleRunnerStack = ports.choiceHiddenZoneRuntime.shuffleRunnerStack;
  revealCorpRdTop = ports.choiceHiddenZoneRuntime.revealCorpRdTop;
  exposeInstalledCorpCardTargets =
    ports.choiceHiddenZoneRuntime.exposeInstalledCorpCardTargets;
  exposeInstalledCorpCardForImplementation =
    ports.choiceHiddenZoneRuntime.exposeInstalledCorpCardForImplementation;
  addCounterToAllInstalledRunnerIcebreakers =
    ports.choiceHiddenZoneRuntime.addCounterToAllInstalledRunnerIcebreakers;
  shuffleCorpCardIntoRd = ports.choiceHiddenZoneRuntime.shuffleCorpCardIntoRd;
  trashCorpInstalledCardsInScoredSourceServer =
    ports.choiceHiddenZoneRuntime.trashCorpInstalledCardsInScoredSourceServer;
  startExposeInstalledCorpCardsChoice =
    ports.choiceHiddenZoneRuntime.startExposeInstalledCorpCardsChoice;
  outermostIceExposures = ports.choiceHiddenZoneRuntime.outermostIceExposures;
  exposeOutermostIceOfEachDataFort =
    ports.choiceHiddenZoneRuntime.exposeOutermostIceOfEachDataFort;
  canInstallCorpRootCardInServer =
    ports.flowRuntimeHosts.canInstallCorpRootCardInServer;
  corpRootAgendaOrNodeCapacityInServer =
    ports.flowRuntimeHosts.corpRootAgendaOrNodeCapacityInServer;
  corpRegionUpgradeIdsInServer =
    ports.flowRuntimeHosts.corpRegionUpgradeIdsInServer;
  startRun = ports.flowRuntimeHosts.startRun;
  runnerTraceCounterEffectDefinitions =
    ports.flowRuntimeHosts.runnerTraceCounterEffectDefinitions;
  runnerCounterDisplayName = ports.flowRuntimeHosts.runnerCounterDisplayName;
  traceCounterEffectDefinitionFor =
    ports.flowRuntimeHosts.traceCounterEffectDefinitionFor;
  runnerUtilityLongtailKindForCard =
    ports.flowRuntimeHosts.runnerUtilityLongtailKindForCard;
  uniqueDirectLongtailImplementationForCard =
    ports.flowRuntimeHosts.uniqueDirectLongtailImplementationForCard;
  isObligationDebtDefinition =
    ports.flowRuntimeHosts.isObligationDebtDefinition;
  isDrawTaxSourceDefinition = ports.flowRuntimeHosts.isDrawTaxSourceDefinition;
  applyRunnerTraceCounterRunStartEffects =
    ports.flowRuntimeHosts.applyRunnerTraceCounterRunStartEffects;
  beginRunnerRunStartOrdering =
    ports.flowRuntimeHosts.beginRunnerRunStartOrdering;
  applyRunStartRandomStrengthBonus =
    ports.flowRuntimeHosts.applyRunStartRandomStrengthBonus;
  continueRun = ports.flowRuntimeHosts.continueRun;
  addCurrentRunAccessCount = ports.flowRuntimeHosts.addCurrentRunAccessCount;
  passCurrentEncounteredIce = ports.flowRuntimeHosts.passCurrentEncounteredIce;
  icebreakerHasSpecial = ports.flowRuntimeHosts.icebreakerHasSpecial;
  corpTraceCounterPoolSourceIds =
    ports.flowRuntimeHosts.corpTraceCounterPoolSourceIds;
  corpTraceCounterPoolCounterType =
    ports.flowRuntimeHosts.corpTraceCounterPoolCounterType;
  corpTraceCounterPoolTotal = ports.flowRuntimeHosts.corpTraceCounterPoolTotal;
  spendCorpTraceCounterPoolCounters =
    ports.flowRuntimeHosts.spendCorpTraceCounterPoolCounters;
  addCorpTraceCounterPoolCounters =
    ports.flowRuntimeHosts.addCorpTraceCounterPoolCounters;
  rabbitTraceLimitReductionForIceTrace =
    ports.flowRuntimeHosts.rabbitTraceLimitReductionForIceTrace;
  archivesAccessRequiresDecisionOrEffect =
    ports.flowRuntimeHosts.archivesAccessRequiresDecisionOrEffect;
  runnerAccessActionHost = ports.flowRuntimeHosts.runnerAccessActionHost;
  runnerEncounterActionHostForState =
    ports.flowRuntimeHosts.runnerEncounterActionHostForState;
  runMovementHostForState = ports.flowRuntimeHosts.runMovementHostForState;
  runRezWindowHostForState = ports.flowRuntimeHosts.runRezWindowHostForState;
  fortRunSideFamiliesHostForState =
    ports.flowRuntimeHosts.fortRunSideFamiliesHostForState;
  encounterEntryHostForState =
    ports.flowRuntimeHosts.encounterEntryHostForState;
  successfulRunInterventionHost =
    ports.flowRuntimeHosts.successfulRunInterventionHost;
  encounterSpecialWindowHostForState =
    ports.flowRuntimeHosts.encounterSpecialWindowHostForState;
  runEndCleanupHost = ports.flowRuntimeHosts.runEndCleanupHost;
  runnerBreakerActionExecutionHost =
    ports.flowRuntimeHosts.runnerBreakerActionExecutionHost;
  startRunActionExecutionHost =
    ports.flowRuntimeHosts.startRunActionExecutionHost;
  rezActionExecutionHost = ports.flowRuntimeHosts.rezActionExecutionHost;
  breachStateHost = ports.flowRuntimeHosts.breachStateHost;
  accessFlowHost = ports.flowRuntimeHosts.accessFlowHost;
  runAccessTransitionHost = ports.flowRuntimeHosts.runAccessTransitionHost;
  edgerunnerTempsInstallActionsRemaining =
    ports.stateRuntimeServices.edgerunnerTempsInstallActionsRemaining;
  valuPakProgramInstallActionsRemaining =
    ports.stateRuntimeServices.valuPakProgramInstallActionsRemaining;
  runnerInstallableProgramIdsForValuPak =
    ports.stateRuntimeServices.runnerInstallableProgramIdsForValuPak;
  shouldOfferRunnerProgramTrashBeforeInstall =
    ports.stateRuntimeServices.shouldOfferRunnerProgramTrashBeforeInstall;
  runnerDrawActionContext = ports.stateRuntimeServices.runnerDrawActionContext;
  cardHasSubtype = ports.stateRuntimeServices.cardHasSubtype;
  effectiveSubtypesForCard =
    ports.stateRuntimeServices.effectiveSubtypesForCard;
  isRegionUpgrade = ports.stateRuntimeServices.isRegionUpgrade;
  isUniqueCard = ports.stateRuntimeServices.isUniqueCard;
  rezzedBlackIceIds = ports.stateRuntimeServices.rezzedBlackIceIds;
  affordableRezzedInstalledIceIdsForRunner =
    ports.stateRuntimeServices.affordableRezzedInstalledIceIdsForRunner;
  unrezzedInstalledIceIds = ports.stateRuntimeServices.unrezzedInstalledIceIds;
  hasInstalledUniqueCardDefinition =
    ports.stateRuntimeServices.hasInstalledUniqueCardDefinition;
  canHostProgramOnDaemon = ports.stateRuntimeServices.canHostProgramOnDaemon;
  hostedProgramStrengthModifier =
    ports.stateRuntimeServices.hostedProgramStrengthModifier;
  icebreakerEncounterStrengthBonus =
    ports.stateRuntimeServices.icebreakerEncounterStrengthBonus;
  rezzedCorpRootCardIds = ports.stateRuntimeServices.rezzedCorpRootCardIds;
  iceStrengthFor = ports.stateRuntimeServices.iceStrengthFor;
  runRemainderStrengthBonusForBreaker =
    ports.stateRuntimeServices.runRemainderStrengthBonusForBreaker;
  breakSubroutineCostBreakdown =
    ports.stateRuntimeServices.breakSubroutineCostBreakdown;
  hasInstalledRunnerApDamageReducerHardware =
    ports.stateRuntimeServices.hasInstalledRunnerApDamageReducerHardware;
  virusCounterImplementationForCard =
    ports.stateRuntimeServices.virusCounterImplementationForCard;
  corpUtilityImplementationForCard =
    ports.stateRuntimeServices.corpUtilityImplementationForCard;
  hasCorpUtilityKind = ports.stateRuntimeServices.hasCorpUtilityKind;
  cardInstallCapabilitiesForDefinition =
    ports.stateRuntimeServices.cardInstallCapabilitiesForDefinition;
  rootInstallRezzesOnInstall =
    ports.stateRuntimeServices.rootInstallRezzesOnInstall;
  installedRunnerVirusSourceIds =
    ports.stateRuntimeServices.installedRunnerVirusSourceIds;
  poxCountersForServer = ports.stateRuntimeServices.poxCountersForServer;
  spyCountersForServer = ports.stateRuntimeServices.spyCountersForServer;
  corpIceInstallTotalCost = ports.stateRuntimeServices.corpIceInstallTotalCost;
  serverDifficultyIncreaseFromRunCounters =
    ports.stateCorpRuntimeResolvers.serverDifficultyIncreaseFromRunCounters;
  discardRandomCorpHqCards = ports.lifecycleRuntime.discardRandomCorpHqCards;
  trashRunnerInstalledProgram =
    ports.lifecycleRuntime.trashRunnerInstalledProgram;
  runnerProgramUsesMemory = ports.lifecycleRuntime.runnerProgramUsesMemory;
  trashRunnerInstalledCardToHeap =
    ports.lifecycleRuntime.trashRunnerInstalledCardToHeap;
  trashRunnerInstalledCardsToHeapBatch =
    ports.lifecycleRuntime.trashRunnerInstalledCardsToHeapBatch;
  returnRunnerInstalledCardToGrip =
    ports.lifecycleRuntime.returnRunnerInstalledCardToGrip;
  removeRunnerInstalledCardFromGame =
    ports.lifecycleRuntime.removeRunnerInstalledCardFromGame;
  returnRunnerInstalledProgramsToGripForAccess =
    ports.lifecycleRuntime.returnRunnerInstalledProgramsToGripForAccess;
  trashCorpInstalledCardToArchives =
    ports.lifecycleRuntime.trashCorpInstalledCardToArchives;
  resolveFortCapacityCleanupChoice =
    ports.lifecycleRuntime.resolveFortCapacityCleanupChoice;
  drawRunnerCard = ports.lifecycleRuntime.drawRunnerCard;
  drawRunnerCards = ports.lifecycleRuntime.drawRunnerCards;
  resumeResourceControlAfterCreditReplacement =
    ports.lifecycleRuntime.resumeResourceControlAfterCreditReplacement;
  resumeRunnerDrawSequenceAfterTagPrevention =
    ports.lifecycleRuntime.resumeRunnerDrawSequenceAfterTagPrevention;
  spendRecurringTraceCreditPool =
    ports.stateCorpRuntimeResolvers.spendRecurringTraceCreditPool;
  resolveTraceHardwareWreckerSuccess =
    ports.stateRuntimeResolvers.resolveTraceHardwareWreckerSuccess;
  resolveTraceTrashRunnerResourceSuccess =
    ports.stateRuntimeResolvers.resolveTraceTrashRunnerResourceSuccess;
  encounterTemporaryTraceCreditsAvailable =
    ports.stateRuntimeResolvers.encounterTemporaryTraceCreditsAvailable;
  spendEncounterTemporaryTraceCredits =
    ports.stateRuntimeResolvers.spendEncounterTemporaryTraceCredits;
  executeEffectCommands = ports.stateRuntimeResolvers.executeEffectCommands;
  withoutVariableIceState = ports.stateRuntimeResolvers.withoutVariableIceState;
  clickCostForAction = ports.stateRuntimeResolvers.clickCostForAction;
  creditCostForAction = ports.stateRuntimeResolvers.creditCostForAction;
  addVirusCounterWithCounterPrevention =
    ports.stateRuntimeResolvers.addVirusCounterWithCounterPrevention;
  preventOneVirusCounterWithCounterPrevention =
    ports.stateRuntimeResolvers.preventOneVirusCounterWithCounterPrevention;
  totalCounters = ports.stateRuntimeResolvers.totalCounters;
  availableRunnerProgramInstallCredits =
    ports.stateRuntimeResolvers.availableRunnerProgramInstallCredits;
  runnerCostPenaltySupportCreditCapacity =
    ports.stateRuntimeResolvers.runnerCostPenaltySupportCreditCapacity;
  openRunnerCostPenaltySupportWindow =
    ports.stateRuntimeResolvers.openRunnerCostPenaltySupportWindow;
  spendRunnerInstallCredits =
    ports.stateRuntimeResolvers.spendRunnerInstallCredits;
  availableRunnerTagRemovalCredits =
    ports.stateRuntimeResolvers.availableRunnerTagRemovalCredits;
}
