import type { Side } from "@netgrid/shared";
import type { RandomHqDiscardContext } from "@netgrid/shared";
/** Declarative typed port for the lifecycleRuntime composition group. */
import type {
  CardDefinitionId,
  CardInstanceId,
  DrawTaxDecision,
  GameState,
  LegalAction,
  PlayerAction,
  RunnerDrawSummary,
  ServerId,
} from "./runtime-shared";

export type LifecycleRuntimePort = {
  discardRandomCorpHqCards: (
    state: GameState,
    maxCount: number,
    purposePrefix: RandomHqDiscardContext,
  ) => CardInstanceId[];
  trashRunnerInstalledProgram: (
    state: GameState,
    cardId: CardInstanceId,
  ) => void;
  runnerProgramUsesMemory: (
    state: GameState,
    cardId: CardInstanceId,
  ) => boolean;
  trashRunnerInstalledCardToHeap: (
    state: GameState,
    cardId: CardInstanceId,
    legalAction?: LegalAction,
    trashController?: Side | "system",
  ) => void;
  trashRunnerInstalledCardsToHeapBatch: (
    state: GameState,
    cardIds: readonly CardInstanceId[],
    legalAction?: LegalAction,
    trashController?: Side | "system",
  ) => void;
  returnRunnerInstalledCardToGrip: (
    state: GameState,
    cardId: CardInstanceId,
  ) => void;
  removeRunnerInstalledCardFromGame: (
    state: GameState,
    cardId: CardInstanceId,
    legalAction?: LegalAction,
  ) => void;
  returnRunnerInstalledProgramsToGrip: (
    state: GameState,
    cardIds: readonly CardInstanceId[],
  ) => {
    returnedDefinitionIds: CardDefinitionId[];
    trashedDefinitionIds: CardDefinitionId[];
    returns: {cardId:CardInstanceId;definitionId:CardDefinitionId;trashedDefinitionIds:CardDefinitionId[]}[];
  };
  returnRunnerInstalledProgramsToGripForAccess: (
    state: GameState,
    cardIds: readonly CardInstanceId[],
  ) => {
    publicPayload: Record<string, string | number | boolean>;
  };
  trashCorpInstalledCardToArchives: (
    state: GameState,
    cardId: CardInstanceId,
    legalAction?: LegalAction,
    visibility?: "preserve" | "overwrite",
    attribution?: "direct" | "rule" | "corp_rule",
  ) => void;
  cleanupCorpRootAgendaOrNodeCapacityAfterLeavePlay: (
    state: GameState,
    serverId: Exclude<ServerId, "new_remote">,
    sourceDefinitionId: CardDefinitionId,
    legalAction?: LegalAction,
  ) => void;
  resolveFortCapacityCleanupChoice: (
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
  ) => void;
  drawRunnerCard: (
    state: GameState,
    drawTaxDecision?: DrawTaxDecision,
  ) => RunnerDrawSummary;
  activeCrashEverettSourceId: (state: GameState) => CardInstanceId | undefined;
  startCrashEverettDrawChoice: (
    state: GameState,
    sourceCardId: CardInstanceId,
    drawnCardIds: readonly CardInstanceId[],
    originActionId?: string,
  ) => void;
  drawRunnerCards: (
    state: GameState,
    amount: number,
    drawTaxDecision?: DrawTaxDecision,
  ) => RunnerDrawSummary;
  resolveCrashEverettDrawChoice: (
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
  ) => void;
  resolveRunnerDrawSequenceChoice: (
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
  ) => void;
  resumeResourceControlAfterCreditReplacement: (state: GameState, legalAction: LegalAction) => void;
  resumeRunnerDrawSequenceAfterTagPrevention: (
    state: GameState,
    legalAction: LegalAction,
  ) => void;
};
