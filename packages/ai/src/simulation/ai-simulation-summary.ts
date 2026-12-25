import type { CURRENT_RULES_BASELINE, GameState } from "@netgrid/shared";
import type { AiSimulationActionSequenceEntry } from "./ai-simulation-action-sequence-entry";
import type { AiSimulationRuntimeFailure } from "./ai-simulation-runtime-failure";
import type { AiQualityMetrics } from "./quality-metric-types";
import type { AgendaProgressionOutcomes } from "./agenda-progression-observation";

export type AiSimulationTerminationKind =
  | "game_result"
  | "action_limit"
  | "runtime_failure";

export type AiSimulationSummary = {
  /** Absent on a validation failure before an Engine match was created. */
  matchId?: string;
  seed: string;
  terminationKind: AiSimulationTerminationKind;
  winner:
    | Exclude<GameState["winner"], null>
    | "action_limit_reached"
    | "runtime_failure";
  gameEndReason?: GameState["gameEndReason"];
  actions: number;
  turns: number;
  finalAgendaPoints: { runner: number; corp: number };
  finalStateHash: string;
  eventLogLength: number;
  /** null means the game was not replayed. */
  replayOk: boolean | null;
  replayErrors: string[];
  actionSequence: AiSimulationActionSequenceEntry[];
  agendaProgressionOutcomes?: AgendaProgressionOutcomes;
  errors: string[];
  runtimeFailures?: AiSimulationRuntimeFailure[];
  cardPoolVersion: typeof CURRENT_RULES_BASELINE.engineSchemaVersion;
  metrics: AiQualityMetrics;
};
