import type {
  CardDefinition,
  CardInstance,
  CardInstanceId,
  ChoiceRequest,
  GameState,
  LegalAction,
  PlayerAction,
  ServerId,
} from "@netgrid/shared";
import type { CardScoredAgendaImplementation } from "../../../ability-engine/definition-types";
import type { ScoredAgendaCreditGain } from "./score-credit-gain";

export type ScoredAgendaPayload = Record<string, string | number | boolean>;

export type ScoredAgendaFlowHost = {
  state: Pick<
    GameState,
    | "corp"
    | "cardInstances"
    | "corpBonusAgendaPoints"
    | "pendingChoice"
    | "purgeableRunnerVirusCounters"
    | "corpRunnerVirusCounterPreventionCharges"
    | "stateVersion"
    | "turnSerial"
    | "phase"
    | "activeSide"
    | "timingPoint"
    | "winner"
  >;
  continueScoreWithAction?: (action: LegalAction) => ScoredAgendaFlowHost;
  runnerResponse?: {
    availableHiddenResources: () => CardInstanceId[];
    spendCredits: (amount: number) => void;
    availableCredits: () => number;
    trashSource: (id: CardInstanceId, action: LegalAction) => boolean;
  };
  legalAction?: LegalAction;
  playerAction?: PlayerAction;
  cards: {
    definitionFor: (cardId: CardInstanceId) => CardDefinition;
    mustInstance: (cardId: CardInstanceId) => CardInstance;
    scoredAgendaForDefinition: (
      definition: CardDefinition,
    ) => CardScoredAgendaImplementation | undefined;
    effectiveAgendaDifficulty: (cardId: CardInstanceId) => number;
    /** Public-only receipt for a title already revealed by the scoring action. */
    quoteSameTitleScoreDifficulty: (definition: CardDefinition) => {
      sourceDefinitionIds: CardDefinition["id"][];
      increase: number;
      previouslyScored: boolean;
    } | undefined;
    hasSubtype: (definition: CardDefinition, subtype: string) => boolean;
    effectiveHasSubtype: (cardId: CardInstanceId, subtype: string) => boolean;
  };
  zones: {
    hostOperationOnScoredAgenda: (
      cardId: CardInstanceId,
      agendaId: CardInstanceId,
    ) => void;
    removeFromAllZones: (cardId: CardInstanceId) => void;
    cleanupEmptyRemotes: () => void;
    corpInstalledCardIds: () => CardInstanceId[];
    mustServer: (serverId: Exclude<ServerId, "new_remote">) => unknown;
  };
  counters: {
    setCardCounter: (
      cardId: CardInstanceId,
      counterType: "agenda" | "mark" | "franchise",
      amount: number,
    ) => void;
    addCardCounter: (
      cardId: CardInstanceId,
      counterType: "boon" | "mark" | "remap" | "rebuild" | "franchise",
      amount: number,
    ) => void;
    cardCounter: (
      cardId: CardInstanceId,
      counterType: "boon" | "mark" | "remap" | "rebuild" | "franchise",
    ) => number;
  };
  credits: {
    gainCorpCredits: ScoredAgendaCreditGain;
    loseAllCorpCredits: () => number;
  };
  flags: {
    markScoredBlackOpsAgendaThisTurn: () => void;
    mandatoryBaseDrawSkipped: () => boolean;
    skipMandatoryBaseDraw: () => void;
    scoredAgendaStartDrawChoiceResolvedSourceIds: () => CardInstanceId[];
    markScoredAgendaStartDrawChoiceResolved: (cardId: CardInstanceId) => void;
    markScoredAgendaStartDrawChoiceSelected: (cardId: CardInstanceId) => void;
  };
  effects: {
    executeOnScore: (
      definition: CardDefinition,
      cardId: CardInstanceId,
    ) => void;
    appendScoredAgendaStartDrawChoiceEffect: (
      cardId: CardInstanceId,
      sourceDefinitionId: number,
      drawnCount: number,
    ) => void;
  };
  draw: {
    drawCorpCard: () => void;
    drawCorpCards: (
      amount: number,
      resultSource?: {
        sourceCardId: CardInstanceId;
        sourceDefinitionId: number;
      },
    ) => void;
  };
  choices: {
    startDistinctFortIceInstall?: (
      cardId: CardInstanceId,
      scoredAgendaSubtypesBefore: readonly string[],
    ) => void;
    startScoreDrawOrInstall?: (cardId: CardInstanceId) => void;
    resolveScoreDrawOrInstall?: () => void;
    startHqToNewRemoteInstallRez: (cardId: CardInstanceId) => void;
    startScoredAgendaFreeRez: (cardId: CardInstanceId) => void;
    startScoredAgendaHqShuffleCredits: (
      cardId: CardInstanceId,
      creditPerAgendaPoint: number,
    ) => void;
    resolveAgendaPurge: (cardId: CardInstanceId) => void;
  };
};

/** Require the already bound scored-agenda action, without changing its authorization. */
export function requireScoredAgendaLegalAction(
  host: Pick<ScoredAgendaFlowHost, "legalAction">,
): LegalAction {
  if (!host.legalAction) throw new Error("Scored-Agenda LegalAction fehlt.");
  return host.legalAction;
}

/** Scored-agenda flow continuation presence check (not the install/rez sequence contract). */
export function requireScoredAgendaPlayerAction(
  host: Pick<ScoredAgendaFlowHost, "playerAction">,
): PlayerAction {
  if (!host.playerAction) throw new Error("Scored-Agenda PlayerAction fehlt.");
  return host.playerAction;
}

export type ScoredAgendaFlowResult = {
  handled: boolean;
  stateChanged?: boolean;
  agendaInstanceId?: CardInstanceId;
  agendaDefinitionId?: number;
  agendaPointsScored?: number;
  bonusAgendaPoints?: number;
  overadvancedBy?: number;
  gainedCredits?: number;
  lostCredits?: boolean;
  placedCounters?: number;
  pendingChoice?: ChoiceRequest;
  resolvedPayload?: ScoredAgendaPayload;
};
