import type {
  DistributeAdvancementCountersEffectImplementation,
  NegotiatedExchangeEffectImplementation,
} from "./definition-types";
import type {
  CardDefinition,
  CardDefinitionId,
  DirectHeapInstallPayment,
  DirectStackInstallHost,
  DirectStackInstallTarget,
  CardInstanceId,
  CounterType,
  GameState,
  RunnerTagAvoidanceSource,
  LegalAction,
  PurgeableRunnerVirusCounterType,
  ServerId,
  Side,
} from "@netgrid/shared";
import type { CardImplementationAbilityLimitHost } from "./card-implementation-ability-limits";
import type {
  CardEffectAdvancementChoiceResult,
  CardEffectAvoidTagResult,
  CardEffectCounterResult,
  CardEffectHiddenInfoResult,
  CardEffectHostedCreditsResult,
  CardEffectRemoveTagsResult,
  CardEffectReturnSourceResult,
  CardEffectTrashSourceResult,
} from "./effect-execution-types";

/** Actual result of the bound inner installation, captured before OnInstall. */
export type HeapProgramInstallResult = {
  definitionId:CardDefinitionId;
  creditsPaid:number;
  payment:DirectHeapInstallPayment;
  paymentPublicPayload:NonNullable<LegalAction["payload"]>;
  target?:DirectStackInstallTarget;
  host?:DirectStackInstallHost;
};

export type CardImplementationRuntimeExtendedDependencies = {
  resolveInstalledCostCleanup?: (
    state: GameState,
    action: LegalAction,
    optionId: string,
  ) => void;
  heapProgramOffers?: (
    state: GameState,
    sourceId: CardInstanceId,
    discount: number,
  ) => LegalAction[];
  installHeapProgram?: (
    state: GameState,
    install: LegalAction,
    discount: number,
    activation:{action:LegalAction;sourceDefinitionId:CardDefinitionId;paid:Record<string,string|number|boolean>},
    output?: import("../mechanics/chronicle-output-context").ChronicleOutputContext,
  ) => HeapProgramInstallResult|undefined;
  startNegotiatedExchange?: (
    state: GameState,
    action: LegalAction,
    sourceId: CardInstanceId,
    effect: NegotiatedExchangeEffectImplementation,
  ) => void;
  startDamageControlVirusChoice?: (
    state: GameState,
    action: LegalAction,
    sourceId: CardInstanceId,
  ) => void;
  canStartCorpHqInstallSequence?: (
    state: GameState,
    count: number,
    localSource?: CardInstanceId,
  ) => boolean;
  startCorpHqInstallSequence?: (
    state: GameState,
    action: LegalAction,
    sourceId: CardInstanceId,
    count: number,
    sameFortThenRoll?: true,
  ) => void;
  canStartHqUpgradeInstall?: (
    state: GameState,
    sourceId: CardInstanceId,
    effect: Extract<
      import("@netgrid/cards/engine").CardEffectImplementation,
      { kind: "install_hq_upgrades_same_fort_then_draw" }
    >,
  ) => boolean;
  startHqUpgradeInstall?: (
    state: GameState,
    action: LegalAction,
    sourceId: CardInstanceId,
    effect: Extract<
      import("@netgrid/cards/engine").CardEffectImplementation,
      { kind: "install_hq_upgrades_same_fort_then_draw" }
    >,
  ) => void;
  canStartCorpHandArchiveAbility?: (
    state: GameState,
    sourceId: CardInstanceId,
    effect: import("@netgrid/cards/engine").CorpHandArchiveEffectImplementation,
  ) => boolean;
  startCorpHandArchiveAbility?: (
    state: GameState,
    action: LegalAction,
    sourceId: CardInstanceId,
    effect: import("@netgrid/cards/engine").CorpHandArchiveEffectImplementation,
  ) => void;
  corpArchivesRootInstallOptions: (
    state: GameState,
  ) => Array<
    Pick<
      import("@netgrid/shared").CorpArchivesRootInstallQuote,
      | "targetCardInstanceId"
      | "targetDefinitionId"
      | "targetServerId"
      | "normalInstallCredits"
      | "mandatoryRezOnInstall"
      | "normalRezCostQuote"
      | "normalRezCreditOutcome"
    >
  >;
  validateCorpArchivesRootInstall: (
    state: GameState,
    action: LegalAction,
  ) => void;
  installCorpRootFromFaceupArchives: (
    state: GameState,
    action: LegalAction,
  ) => CardEffectHiddenInfoResult;
  rezzedIceTargetCount: (state: GameState) => number;
  unrezzedIceTargetCount: (state: GameState) => number;
  rezzedBlackIceTargetCount: (state: GameState) => number;
  installedAdvanceableCorpCardTargetCount: (state: GameState) => number;
  moveAdvancementCounterOptionCount: (
    state: GameState,
    sourceCardId: CardInstanceId,
    source: "chosen_card" | "source_card",
    maxAmount: number | "all",
    minimumAmount: 0 | 1,
  ) => number;
  corpHqCardCount: (state: GameState) => number;
  runnerValuPakInstallableProgramCount: (state: GameState) => number;
  startPayRezCostToTrashRezzedIceChoice: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
  ) => CardEffectHiddenInfoResult;
  startRunnerTemporaryConnectionChoice: (
    state: GameState,
    legalAction: LegalAction,
    source: CardInstanceId,
    definition: CardDefinition["id"],
  ) => CardEffectHiddenInfoResult;
  startRunnerUninstallForStackInstall: (
    state: GameState,
    legalAction: LegalAction,
    source: CardInstanceId,
    definition: CardDefinition["id"],
  ) => CardEffectHiddenInfoResult;
  startBadPublicityTrade: (
    state: GameState,
    legalAction: LegalAction,
    source: CardInstanceId,
    definition: CardDefinition["id"],
    mode: "corp_agenda_points" | "runner_gain_credits",
  ) => CardEffectHiddenInfoResult;
  startTrashUnrezzedIceChoice: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
  ) => CardEffectHiddenInfoResult;
  startCorpChoiceRezOrTrashIceChoice: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
  ) => CardEffectHiddenInfoResult;
  startCorpChoiceDerezLastRezzedBlackIceOrBadPublicityChoice: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
  ) => CardEffectHiddenInfoResult;
  startDerezRezzedBlackIceChoice: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
  ) => CardEffectHiddenInfoResult;
  startCorpDiscardHqWithRetainPayment: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    retainCostPerCard: number,
  ) => CardEffectHiddenInfoResult;
  startRunnerProgramInstallActionBundle: (
    state: GameState,
    legalAction: LegalAction,
    actionCount: 3 | 5,
    temporaryCredit: 0 | 1,
  ) => CardEffectHiddenInfoResult;
  addCounterToAllInstalledRunnerIcebreakers: (
    state: GameState,
    counterType: CounterType,
    amount: number,
  ) => CardEffectCounterResult;
  shuffleSourceIntoCorpRd: (
    state: GameState,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
  ) => CardEffectHiddenInfoResult;
  trashCorpInstalledCardsInSourceServer: (
    state: GameState,
    legalAction: LegalAction | undefined,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
  ) => CardEffectHiddenInfoResult;
  trashCorpInstalledCardToArchives: (
    state: GameState,
    legalAction: LegalAction | undefined,
    targetCardId: CardInstanceId,
  ) => CardEffectHiddenInfoResult;
  gainRunnerEventAgendaPoint: (
    state: GameState,
    legalAction: LegalAction,
    sourceDefinitionId: CardDefinition["id"],
    amount: 1,
  ) => CardEffectHiddenInfoResult;
  scoreSourceAsAgenda: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
  ) => CardEffectHiddenInfoResult;
  corpRandomDiscardFromHq: (
    state: GameState,
    sourceDefinitionId: CardDefinition["id"],
    count: number,
  ) => CardEffectHiddenInfoResult;
  addHostedCredits: (
    state: GameState,
    sourceCardId: CardInstanceId,
    amount: number,
  ) => CardEffectHostedCreditsResult;
  addCountersToSource: (
    state: GameState,
    sourceCardId: CardInstanceId,
    counterType: Extract<
      CounterType,
      | "ablative"
      | "trauma"
      | "boon"
      | "puzzle"
      | "acid"
      | "leech"
      | "quality"
      | "emergency_power"
    >,
    amount: number,
  ) => CardEffectCounterResult;
  addCorpPurgeableRunnerVirusCounter: (
    state: GameState,
    legalAction: LegalAction,
    counterType: Extract<PurgeableRunnerVirusCounterType, "pipe">,
    amount: 1,
    sourceDefinitionId: CardDefinition["id"],
  ) => CardEffectCounterResult;
  removeRunnerTags: (
    state: GameState,
    mode: "amount" | "up_to_amount" | "all",
    amount?: number,
  ) => CardEffectRemoveTagsResult;
  avoidNextTag: (state: GameState, amount: 1, source: RunnerTagAvoidanceSource) => CardEffectAvoidTagResult;
  addRunnerTagsWithPrevention: (
    state: GameState,
    legalAction: LegalAction,
    amount: number,
    sourceDefinitionId: CardDefinition["id"],
  ) => boolean;
  returnSourceToGripIfPaid: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    amount: number,
  ) => CardEffectReturnSourceResult;
  takeHostedCredits: (
    state: GameState,
    sourceCardId: CardInstanceId,
    side: Side,
    amount: number | "all",
  ) => CardEffectHostedCreditsResult;
  trashSourceWhenEmpty: (
    state: GameState,
    sourceCardId: CardInstanceId,
  ) => CardEffectTrashSourceResult;
  trashSource: (
    state: GameState,
    sourceCardId: CardInstanceId,
    legalAction?: LegalAction,
  ) => CardEffectTrashSourceResult;
  removeSource: (
    state: GameState,
    sourceCardId: CardInstanceId,
    legalAction?: LegalAction,
  ) => {
    sourceRemoved: boolean;
    publicPayload?: Record<string, string | number | boolean>;
  };
  revealHiddenRunnerResource: (
    state: GameState,
    sourceCardId: CardInstanceId,
  ) => Record<string, string | number | boolean>;
  addCurrentRunAccessCount: (
    state: GameState,
    server: Extract<ServerId, "hq" | "rd">,
    amount: number,
  ) => CardEffectHiddenInfoResult;
  passCurrentEncounteredIce: (
    state: GameState,
    legalAction: LegalAction,
    subtypeRequired?: "ap",
  ) => CardEffectHiddenInfoResult;
  rezInstalledIceWithLifecycleCounters: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
    input: {
      counterType: Extract<CounterType, "kludge" | "term">;
      amount: number;
      amountKind:
        | "bounded_x_by_rez_cost_min_one"
        | "chosen_x_min_one"
        | "target_rez_cost";
      lifecycle:
        | "remove_one_counter_start_corp_turn_trash_on_last"
        | "rent_to_own_start_corp_turn";
    },
  ) => CardEffectHiddenInfoResult;
  startCorpArchivesIceHostRez?: (
    state: GameState, sourceCardId: CardInstanceId, legalAction: LegalAction,
  ) => void;
  startCorpIceRedistribution?: (
    state: GameState, sourceCardId: CardInstanceId,
  ) => void;
  rezInstalledIceWithCreditReduction: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    reduction: number,
  ) => CardEffectHiddenInfoResult;
  replaceFortCardsFromHq: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
  ) => CardEffectHiddenInfoResult;
  doubleChosenIceStrengthUntilEndOfTurn: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
    targetIceId: CardInstanceId,
    maxStrength: number,
  ) => CardEffectHiddenInfoResult;
  trashTopCorpRdCards: (
    state: GameState,
    legalAction: LegalAction,
    sourceDefinitionId: CardDefinition["id"],
    amount: 2,
  ) => CardEffectHiddenInfoResult;
  startDistributeAdvancementCounters: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
    effect: DistributeAdvancementCountersEffectImplementation,
    sourceAbilityId: number,
    effectIndex: number,
    sourceServerId?: Exclude<ServerId, "new_remote">,
  ) => CardEffectAdvancementChoiceResult;
  startMoveAdvancementCounters: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
    source: "chosen_card" | "source_card",
    maxAmount: number | "all",
    minimumAmount: 0 | 1,
  ) => CardEffectAdvancementChoiceResult;
  addCurrentEncounterAdditionalSubroutine: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
    sourceTitle: string,
    input: {
      subroutineKind: "end_the_run" | "end_the_run_unless_runner_pays";
      amount?: number;
    },
  ) => CardEffectHiddenInfoResult;
  abilityLimits: CardImplementationAbilityLimitHost;
};
