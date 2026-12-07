import type { CorpDrawCountFacts } from "./corp-installed-draw-quote";

/** Actor-private counts for one current, committed score-reward option. */
export type CorpDrawChoiceQuote = CorpDrawCountFacts & {
  schemaVersion: 1;
  choiceId: string;
  optionId: string;
  stateVersion: number;
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
};
