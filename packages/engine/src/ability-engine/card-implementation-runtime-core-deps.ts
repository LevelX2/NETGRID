import type {
  ActionType,
  CardDefinition,
  CardInstance,
  CardInstanceId,
  CounterType,
  DamageType,
  GameState,
  LegalAction,
  ResolvedGameEffect,
  RunnerPrepaidRunRoute,
  ServerId,
  Side,
} from "@netgrid/shared";
import type {
  CardEffectDamageResult,
  CardEffectDrawCardsResult,
  CardEffectCreditGainResult,
  CardEffectMakeRunOptions,
  CardEffectMakeRunResult,
} from "./effect-execution-types";
import type {
  ActivatedCardAbilityImplementation,
  CardTraceSuccessEffectImplementation,
  TraceEffectImplementation,
} from "./definition-types";

export type RuntimeEffectCollector = ResolvedGameEffect[];

export type CardImplementationRuntimeCoreDependencies = {
  /** Required when emitting a count-only activated draw cost quote. */
  cloneStateForQuote?: (state: GameState) => GameState;
  bindCorpDrawZoneQuote?: (
    state: GameState,
    afterCosts: GameState,
    action: LegalAction,
    amount: number,
  ) => void;
  signedActivatedRunRoutes?: (
    state: GameState,
    activationCredits: number,
  ) => Array<{
    serverId: Exclude<ServerId, "new_remote">;
    serverLabel: string;
    serverKind: "hq" | "rd" | "archives" | "remote";
    taxCredits: number;
    lossCredits: number;
  }>;
  fundSignedActivatedRun?: (
    state: GameState,
    action: LegalAction,
  ) => "paid" | "waiting";
  quotePrepaidRunRoutes?: (
    state: GameState,
    sourceId: CardInstanceId,
    ability: ActivatedCardAbilityImplementation,
  ) => RunnerPrepaidRunRoute[] | undefined;
  resumePrepaidRunPayment?: (state: GameState, action: LegalAction) => boolean;
  corpGeneralCreditAvailability: (state: GameState) => number;
  definitionFor: (state: GameState, cardId: CardInstanceId) => CardDefinition;
  effectiveIceRunSubroutines: (
    state: GameState,
    iceId: CardInstanceId,
    definition: CardDefinition,
  ) => NonNullable<CardDefinition["subroutines"]>;
  mustInstance: (
    source: Record<CardInstanceId, CardInstance>,
    cardId: CardInstanceId,
  ) => CardInstance;
  cardCounter: (
    state: GameState,
    cardId: CardInstanceId,
    counterType: CounterType,
  ) => number;
  rezzedCorpRootCardIds: (state: GameState) => CardInstanceId[];
  runnerInstalledCardIds: (state: GameState) => CardInstanceId[];
  runnerRunAttemptsLastTurn: (state: GameState) => number;
  runnerRunAttemptsThisGame: (state: GameState) => number;
  runnerTrashedNodeLastTurn: (state: GameState) => boolean;
  runnerTrashedAdvertisementThisTurn: (state: GameState) => boolean;
  runnerTrashedTransactionsThisTurn: (state: GameState) => boolean;
  runnerInstalledResourceLastTurn: (state: GameState) => boolean;
  runnerWasDamagedDuringLastThreeActions: (state: GameState) => boolean;
  runnerMadeSuccessfulRunOnServerThisTurn: (
    state: GameState,
    server: Extract<ServerId, "hq" | "rd" | "archives"> | "any_data_fort",
  ) => boolean;
  runnerLiberatedAgendaSubtypeThisTurn: (
    state: GameState,
    subtype: "research" | "gray_ops" | "black_ops",
  ) => boolean;
  corpScoredAgendaSubtypeLastTurn: (
    state: GameState,
    subtype: "asset" | "black_ops",
  ) => boolean;
  spendClick: (state: GameState, side: Side) => void;
  spendCredits: (state: GameState, side: Side, amount: number) => void;
  syncPendingChoiceAfterRunnerCostPenaltySupport: (state: GameState) => void;
  gainCredits: (
    state: GameState,
    input: {
      side: Side;
      amount: number;
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinition["id"];
      gainOrdinal: number;
      kind: "standard" | "temporary_grant";
      reason: string;
      destination?:
        | { kind: "normal_pool" }
        | {
            kind: "runner_run_temporary";
            sourceDefinitionId: CardDefinition["id"];
            returnUnusedAtRunEnd: true;
          };
    },
  ) => CardEffectCreditGainResult;
  grantSourceBoundActions: (
    state: GameState,
    input: {
      side: Side;
      sourceCardInstanceId: CardInstanceId;
      sourceDefinitionId: CardDefinition["id"];
      amount: number;
    },
  ) => number;
  createAction: (
    state: GameState,
    side: Side,
    type: ActionType,
    label: string,
    source: LegalAction["source"],
    costs?: LegalAction["costs"],
    payload?: LegalAction["payload"],
  ) => LegalAction;
  appendResolvedEffectsToPayload: (
    legalAction: LegalAction | undefined,
    effects: RuntimeEffectCollector,
  ) => void;
  drawCards: (
    state: GameState,
    side: Side,
    amount: number,
    deckEnd?: "bottom",
  ) => CardEffectDrawCardsResult;
  damageRunner: (
    state: GameState,
    legalAction: LegalAction,
    sourceDefinitionId: CardDefinition["id"],
    damageType: Extract<DamageType, "meat" | "net" | "core">,
    amount: number,
    sourceController: Side,
    sourceCardId?: CardInstanceId,
  ) => CardEffectDamageResult;
  unpreventableDamageRunner: (
    state: GameState,
    legalAction: LegalAction,
    sourceDefinitionId: CardDefinition["id"],
    damageType: Extract<DamageType, "meat" | "net" | "core">,
    amount: number,
  ) => CardEffectDamageResult;
  startTrace: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
    traceLimit: number,
    successEffects: readonly CardTraceSuccessEffectImplementation[],
    initiation?: Pick<TraceEffectImplementation, "condition" | "optional">,
  ) => Record<string, string | number | boolean>;
  queueRequiredInstallRun?: (
    state: GameState,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
    installation?: LegalAction,
  ) => void;
  canStartRunOnServer: (
    state: GameState,
    serverId: Exclude<ServerId, "new_remote">,
  ) => boolean;
  startRun: (
    state: GameState,
    legalAction: LegalAction,
    serverId: Exclude<ServerId, "new_remote">,
    options: CardEffectMakeRunOptions,
  ) => CardEffectMakeRunResult;
  finishRun: (
    state: GameState,
    legalAction: LegalAction,
    successful: boolean,
  ) => { publicPayload: Record<string, string | number | boolean> };
};
