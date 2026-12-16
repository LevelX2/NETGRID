import type { VisibleCard } from "./visible-card";

/** Conditional contribution on the current board, before start effects, movement or opponent responses. */
export type RunEncounterStrengthEffect = {
  encounterIceStrengthDelta?: number;
  encounterIceBaseStrengthZeroSubtype?: "code_gate" | "wall";
  ignoreApSubroutinesAndNetCoreDamage?: true;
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
  encounterIceStrengthDelta?: number;
  encounterIceBaseStrengthZeroSubtype?: "code_gate" | "wall";
  ignoreApSubroutinesAndNetCoreDamage?: true;
  /** Only already known rezzed ICE; future rez and opponent responses remain a boundary. */
  ice: VisibleCard[];
};

/** Private-to-Runner witness that a real install and its protected action can
 * lead through a public, deterministic fort to an immediate victory. */
export type RunnerProtectedRunInstallationQuote = {
  schemaVersion: 1;
  stateVersion: number;
  installActionId: string;
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
  activationAbilityId: number;
  targetServerId: string;
  agendaDefinitionId: number;
  installCredits: number;
  creditsAfterVictory: number;
};
