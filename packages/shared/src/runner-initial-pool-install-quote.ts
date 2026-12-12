import type { Cost, LegalActionPayload } from "./action-payload";
import type { RunnerRunContinuationBoard } from "./runner-run-continuation-board";

/** Current native installation, including costs and all public board consequences. */
export type RunnerInitialPoolInstallQuote = {
  schemaVersion: "runner-initial-pool-install-v1";
  visibility: "runner_private";
  assumption: "after_current_install_before_next_action";
  actionId: string;
  stateVersion: number;
  targetCardInstanceId: string;
  targetDefinitionId: number;
  costs: Cost[];
  options: LegalActionPayload | undefined;
} & (
  | {
      complete: false;
      reason: "pending_installation" | "unresolved_transition";
    }
  | { complete: true; after: RunnerRunContinuationBoard }
);
