import type { CardDefinitionId, CardInstanceId } from "./identifiers";

/** Count-only, actor-private receipt after the real activation cost owner. */
export type CorpActivatedDrawQuote = {
  schemaVersion: 1;
  actionId: string;
  stateVersion: number;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  sourceAbilityId: number;
  cost: { clicks: number; credits: number; consumesSource: boolean };
  handLimitAfterCosts: number;
} & (
  | { complete: true }
  | { complete: false; reason: "activation_cost_response_required" }
);
