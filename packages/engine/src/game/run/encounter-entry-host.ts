import type {
  CardDefinition,
  CardInstance,
  CardInstanceId,
  CorpServer,
  GameState,
  LegalAction,
  RandomPurpose,
  ServerId,
} from "@netgrid/shared";

export type EncounterEntryHost = {
  state: GameState;
  cards: {
    definitionFor: (cardId: CardInstanceId) => CardDefinition;
    cardInstanceFor: (cardId: CardInstanceId) => CardInstance;
    runnerInstalledCardIds: () => CardInstanceId[];
    effectiveSubtypesForCard: (
      cardId: CardInstanceId,
      definition: CardDefinition,
    ) => readonly string[];
  };
  servers: {
    mustServer: (
      serverId: Exclude<ServerId, "new_remote"> | string,
    ) => CorpServer;
    publicServerLabel: (
      serverId: Exclude<ServerId, "new_remote">,
    ) => string | undefined;
  };
  run: {
    corpRootRezActionsAvailable: () => boolean;
  };
  callbacks: {
    finishRun: (successful: boolean, legalAction?: LegalAction) => void;
    continueRun?: (legalAction?: LegalAction) => void;
    rollDie?: (purpose: RandomPurpose) => number;
    trashIceForRdExchange?: (cardId: CardInstanceId) => void;
  };
};
