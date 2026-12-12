import type { VisibleRun } from "./visible-run";
import type { Cost } from "./action-payload";
import type { RunId } from "./identifiers";
import type { RunnerRunContinuationBoard } from "./runner-run-continuation-board";

/** Actor-private facts after the current native install, before encounter entry. */
export type RunnerPreEncounterInstallQuote = {
  schemaVersion: "runner-pre-encounter-install-v1";
  visibility: "runner_private";
  condition: "after_current_install_before_encounter_entry_and_responses";
  actionId: string;
  stateVersion: number;
  runId: RunId;
  serverId: string;
  iceId: string;
  iceIndex: number;
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
  capabilityId: number;
  targetCardInstanceId: string;
  targetDefinitionId: number;
  hostCardInstanceId: string | null;
  costs: Cost[];
} & (
  | {
      complete: false;
      reason: "pending_installation" | "unresolved_transition";
    }
  | {
      complete: true;
      after: RunnerRunContinuationBoard;
      runAfter: Pick<
        VisibleRun,
        "badPublicityCredits" | "runnerRunTemporaryCredits"
      >;
    }
);
