import type { VisibleCard } from "./visible-card";

/** Conditional contribution on the current board, before start effects, movement or opponent responses. */
export type RunEncounterStrengthEffect = {
  encounterIceStrengthDelta: number;
  successfulRunSourceCardId: string;
  successfulRunSourceDefinitionId: number;
};
export type RunEncounterProjectionQuote = {
  schemaVersion: 1;
  context: "current_board_before_run_start_effects";
  actionId: string;
  stateVersion: number;
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
  sourceAbilityId: number;
  targetServerId: string;
  encounterIceStrengthDelta: number;
  /** Only already known rezzed ICE; future rez and opponent responses remain a boundary. */
  ice: VisibleCard[];
};
