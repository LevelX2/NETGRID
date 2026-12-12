import type { CardDefinitionId, CardInstanceId, RunId } from "./identifiers";
import type { VisibleCard } from "./visible-card";

/** Actor-private result of the offered canonical current-encounter action.
 * The Engine continuation still requires a fresh decision after application. */
export type RunnerEncounterIceStrengthQuote = {
  schemaVersion: "runner-encounter-ice-strength-v1";
  actionId: string;
  stateVersion: number;
  runId: RunId;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  targetIceId: CardInstanceId;
  sourceTrashed: true;
  creditCost: number;
  projectedIce: VisibleCard;
  projectedRig: VisibleCard[];
};
