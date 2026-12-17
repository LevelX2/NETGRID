import type { CardDefinitionId, CardInstanceId } from "./identifiers";

export type ArchiveServiceRule = {
  counterAmount: 1;
  runnerTagAmount: 1;
  runnerCreditsPerCorpTrash: 1;
  corpRemovalClicks: 1;
  corpRemovalCredits: 1;
};

export type ArchiveServiceState = {
  sourceDefinitionId: CardDefinitionId;
  markers: number;
  rule: ArchiveServiceRule;
  latestCompletedTrash?: {
    stateVersion: number;
    cardIds: CardInstanceId[];
    cardDefinitionIds: CardDefinitionId[];
    runnerCredits: number;
  };
};
