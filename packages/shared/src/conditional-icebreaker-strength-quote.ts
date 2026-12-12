import type { CardDefinitionId, CardInstanceId } from "./identifiers";

/** Additive contributions under the current board's encounter assumption.
 * No future lifecycle choice or changed counter is included. */
export type ConditionalIcebreakerStrengthQuote = {
  schemaVersion: 1;
  stateVersion: number;
  iceInstanceId: CardInstanceId;
  iceDefinitionId: CardDefinitionId;
  assumption: "current_rig_encountering_this_ice";
  sourceCardInstanceIds: CardInstanceId[];
  contributions: Array<{
    sourceCardInstanceId: CardInstanceId;
    targetCardInstanceId: CardInstanceId;
    amount: number;
  }>;
};
