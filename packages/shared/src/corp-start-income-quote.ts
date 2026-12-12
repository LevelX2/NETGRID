import type { CardInstanceId } from "./identifiers";
import type { ServerId } from "./server-ids";

/** Corp-private eligibility for the actual previous completed Runner turn.
 * Base credits are requests before gain modifiers, never future liquidity. */
export type CorpStartIncomeQuote = {
  schemaVersion: 1;
  scope: "previous_completed_runner_turn_before_gain_modifiers";
  stateVersion: number;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: number;
  sourceServerId: Exclude<ServerId, "new_remote">;
  baseCreditsDue: number;
};
